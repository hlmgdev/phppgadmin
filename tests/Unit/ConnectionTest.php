<?php
use PHPUnit\Framework\TestCase;
use PHPUnit\Framework\Attributes\AllowMockObjectsWithoutExpectations;

class ConnectionTestADODBStub {
    public $_connectionID = null;
    public $pgVersion = '18.0';
    private $versionString;

    public function __construct($versionString) {
        $this->versionString = $versionString;
    }

    public function Execute($sql) {
        return new class($this->versionString) {
            public $fields;
            public function __construct($versionString) {
                $this->fields = array('version' => "PostgreSQL " . $versionString);
            }
            public function RecordCount() { return 1; }
        };
    }

    public function ErrorNo() { return 0; }
    public function setFetchMode($mode) {}
    public function connect($host, $user, $password, $db) {}
}

class ConnectionTest extends TestCase {

    /**
     * Test version detection logic in getDriver
     */
    #[AllowMockObjectsWithoutExpectations]
    public function testGetDriverVersions() {
        // Test PostgreSQL 18.0 (Modern default fallback)
        $connStub = new ConnectionTestADODBStub('18.0.1');
        $connection = $this->getMockBuilder(Connection::class)
                           ->disableOriginalConstructor()
                           ->onlyMethods(array('getLastError'))
                           ->getMock();
        $connection->method('getLastError')->willReturn('');
        $connection->conn = $connStub;
        $description = '';
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres', $driver);
        $this->assertSame('PostgreSQL 18.0.1', $description);

        // Test PostgreSQL 17.1
        $connStub = new ConnectionTestADODBStub('17.1');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres17', $driver);
        $this->assertSame('PostgreSQL 17.1', $description);

        // Test PostgreSQL 16.2
        $connStub = new ConnectionTestADODBStub('16.2');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres16', $driver);
        $this->assertSame('PostgreSQL 16.2', $description);

        // Test PostgreSQL 15.3
        $connStub = new ConnectionTestADODBStub('15.3');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres15', $driver);
        $this->assertSame('PostgreSQL 15.3', $description);

        // Test PostgreSQL 14.4
        $connStub = new ConnectionTestADODBStub('14.4');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres14', $driver);
        $this->assertSame('PostgreSQL 14.4', $description);

        // Test PostgreSQL 13.2 (Specific legacy version class)
        $connStub = new ConnectionTestADODBStub('13.2');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres13', $driver);
        $this->assertSame('PostgreSQL 13.2', $description);

        // Test PostgreSQL 9.6.5
        $connStub = new ConnectionTestADODBStub('9.6.5');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres96', $driver);

        // Test PostgreSQL 7.4.2 (Supported legacy border)
        $connStub = new ConnectionTestADODBStub('7.4.2');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertSame('Postgres74', $driver);

        // Test PostgreSQL 7.3.1 (Unsupported legacy version)
        $connStub = new ConnectionTestADODBStub('7.3.1');
        $connection->conn = $connStub;
        $driver = $connection->getDriver($description);
        $this->assertNull($driver);
    }

    /**
     * Test instantiation and help pages for all modern Postgres driver classes.
     */
    public function testDriversInstantiationAndHelpPages() {
        $GLOBALS['conf']['help_base'] = 'https://www.postgresql.org/docs/%s/static/';

        $connStub = $this->createStub(ConnectionTestADODBStub::class);

        // Test the latest Postgres driver (version 18) which loads the entire help chain
        $postgresDriver = new Postgres($connStub);
        $this->assertSame(18.0, $postgresDriver->major_version);
        $helpPages = $postgresDriver->getHelpPages();
        $this->assertIsArray($helpPages);
        $this->assertArrayHasKey('pg.database', $helpPages);
        $this->assertSame('managing-databases.html', $helpPages['pg.database']);
        $this->assertSame("https://www.postgresql.org/docs/18/static/", $postgresDriver->help_base);

        // For intermediate drivers, verify instantiation and correct major_version
        $drivers = array(
            'Postgres17' => 17.0,
            'Postgres16' => 16.0,
            'Postgres15' => 15.0,
            'Postgres14' => 14.0,
            'Postgres13' => 13.0
        );

        foreach ($drivers as $className => $majorVersion) {
            $this->assertTrue(class_exists($className), "Class {$className} should exist");
            $driverInstance = new $className($connStub);
            $this->assertSame($majorVersion, $driverInstance->major_version);
        }
    }
}

