<?php

use PHPUnit\Framework\TestCase;

/**
 * Runtime conformance test: exercises the real Postgres driver against a live
 * server and fails if any PHP deprecation/warning/notice is emitted.
 *
 * Auto-skips when no database is reachable, so the unit suite stays green
 * without a server. Connection params come from standard libpq env vars
 * (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE) with localhost defaults.
 */
class DriverRuntimeTest extends TestCase {

    private static $connection;
    private static $skipReason;
    private static $schema = 'ppa_runtime_test';

    /** @var string[] Collected PHP diagnostics during a guarded run. */
    private $diagnostics = array();

    public static function setUpBeforeClass(): void {
        global $conf, $misc;
        $conf['owned_only'] = false;
        $conf['show_system'] = false;

        $host = getenv('PGHOST') ?: 'localhost';
        $port = getenv('PGPORT') ?: '5432';
        $user = getenv('PGUSER') ?: 'postgres';
        $pass = getenv('PGPASSWORD') !== false ? getenv('PGPASSWORD') : '';
        $db   = getenv('PGDATABASE') ?: 'postgres';

        // Cheap raw probe first. Building the full Connection on an unreachable
        // server would trigger the app's ADODB error flow (error page + exit),
        // aborting the run. pg_connect errors are suppressed so the skip is clean.
        $probe = @pg_connect("host={$host} port={$port} user={$user} password={$pass} dbname={$db}");
        if ($probe === false) {
            self::$skipReason = "No PostgreSQL reachable at {$host}:{$port}";
            return;
        }
        pg_close($probe);

        try {
            $conn = new Connection($host, $port, 'disable', $user, $pass, $db);
            self::$connection = $conn;
            self::seedSchema($conn->conn->_connectionID);
        } catch (\Throwable $e) {
            self::$skipReason = 'PostgreSQL connection failed: ' . $e->getMessage();
            self::$connection = null;
        }
    }

    public static function tearDownAfterClass(): void {
        if (self::$connection !== null) {
            @pg_query(self::$connection->conn->_connectionID,
                'DROP SCHEMA IF EXISTS ' . self::$schema . ' CASCADE');
        }
        self::$connection = null;
    }

    private static function seedSchema($pgId): void {
        $s = self::$schema;
        $sql = "
            DROP SCHEMA IF EXISTS {$s} CASCADE;
            CREATE SCHEMA {$s};
            CREATE TABLE {$s}.t1 (id serial PRIMARY KEY, name text NOT NULL,
                amount numeric(10,2) DEFAULT 0, created timestamptz DEFAULT now(), flag boolean);
            CREATE INDEX t1_name_idx ON {$s}.t1(name);
            CREATE TABLE {$s}.t2 (id int REFERENCES {$s}.t1(id), note text);
            CREATE VIEW {$s}.v1 AS SELECT id, name FROM {$s}.t1;
            CREATE SEQUENCE {$s}.s1;
            CREATE FUNCTION {$s}.f1(a int) RETURNS int AS \$\$ SELECT a+1 \$\$ LANGUAGE sql;
            INSERT INTO {$s}.t1(name,amount,flag)
                VALUES ('alpha',1.50,true),('beta',2.00,false),('gamma',3,NULL);
            COMMENT ON TABLE {$s}.t1 IS 'runtime test table';
        ";
        if (@pg_query($pgId, $sql) === false) {
            self::$skipReason = 'Schema seed failed: ' . pg_last_error($pgId);
            self::$connection = null;
        }
    }

    protected function setUp(): void {
        if (self::$connection === null) {
            $this->markTestSkipped(self::$skipReason ?? 'No database available');
        }
        global $misc, $data;
        $_REQUEST['server'] = 'localhost:5432:disable';
        $_SESSION['webdbLogin']['localhost:5432:disable'] =
            array('username' => 'postgres', 'password' => '');
        $misc = new Misc();
    }

    /** Install a collecting error handler, run $fn, return on completion. */
    private function guard(callable $fn): void {
        set_error_handler(function ($n, $s, $f, $l) {
            $map = array(E_DEPRECATED=>'DEPRECATED', E_USER_DEPRECATED=>'USER_DEPRECATED',
                E_NOTICE=>'NOTICE', E_USER_NOTICE=>'USER_NOTICE',
                E_WARNING=>'WARNING', E_USER_WARNING=>'USER_WARNING');
            $this->diagnostics[] = ($map[$n] ?? "E_$n") . ": $s @ " . basename($f) . ":$l";
            return true;
        });
        try {
            $fn();
        } finally {
            restore_error_handler();
        }
    }

    private function makeDriver() {
        global $data;
        $desc = '';
        $driverName = self::$connection->getDriver($desc);
        $this->assertNotNull($driverName, 'Driver should be resolved for live server');
        // Load the driver class exactly like the app does (Misc.php): the file
        // self-includes its parent chain via relative paths, so cwd must be root.
        if (!class_exists($driverName)) {
            include_once './classes/database/' . $driverName . '.php';
        }
        $data = new $driverName(self::$connection->conn);
        $data->conn->setFetchMode(ADODB_FETCH_ASSOC);
        $data->setSchema(self::$schema);
        return $data;
    }

    private function drain($rs, int $limit = 200): void {
        if (!is_object($rs) || !isset($rs->EOF)) return;
        $i = 0;
        while (!$rs->EOF && $i++ < $limit) { $rs->moveNext(); }
    }

    public function testCatalogAndRenderEmitNoDeprecations(): void {
        $this->guard(function () {
            $data = $this->makeDriver();

            // Proof of real execution against the live catalog.
            $dbs = $data->getDatabases();
            $this->assertGreaterThanOrEqual(1, $dbs->recordCount());
            $tbls = $data->getTables();
            $this->assertGreaterThanOrEqual(2, $tbls->recordCount(), 'seeded t1 + t2');

            $methods = array('getSchemas','getRoles','getUsers','getTablespaces','getLanguages',
                'getViews','getSequences','getFunctions','getTypes','getDomains',
                'getAggregates','getOpClasses','getCasts','getConstraintsWithSchema');
            foreach ($methods as $m) {
                if (method_exists($data, $m)) { $this->drain($data->$m()); }
            }

            // Per-table drilldown.
            $tbls->moveFirst();
            $tbl = $tbls->fields['relname'];
            foreach (array('getTableAttributes','getConstraints','getIndexes','getTableRows',
                'getTableComment','getReferrers') as $m) {
                if (method_exists($data, $m)) { $this->drain($data->$m($tbl)); }
            }

            // Render layer: real rows of mixed types incl. NULL through printVal.
            global $misc;
            $rs = $data->selectSet("SELECT id, name, amount, created, flag FROM "
                . self::$schema . ".t1 ORDER BY id");
            $types = array('id'=>'int4','name'=>'text','amount'=>'numeric',
                'created'=>'timestamptz','flag'=>'bool');
            $rendered = 0;
            while (is_object($rs) && !$rs->EOF) {
                foreach ($rs->fields as $col => $val) {
                    $misc->printVal($val, $types[$col] ?? 'text', array('null' => true));
                }
                $rendered++;
                $rs->moveNext();
            }
            $this->assertSame(3, $rendered, 'three seeded rows rendered');
        });

        $this->assertSame(array(), $this->diagnostics,
            "Driver/render layer must emit zero PHP deprecations/warnings/notices on PHP "
            . PHP_VERSION . ":\n" . implode("\n", $this->diagnostics));
    }
}
