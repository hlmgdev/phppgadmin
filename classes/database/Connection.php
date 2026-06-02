<?php

/**
 * Class to represent a database connection
 *
 * $Id: Connection.php,v 1.15 2008/02/18 21:42:47 ioguix Exp $
 */

include_once('./classes/database/ADODB_base.php');

#[AllowDynamicProperties]
class Connection {

	public mixed $conn;

	// The backend platform.  Set to UNKNOWN by default.
	public string $platform = 'UNKNOWN';
	public string $pgVersion = '';
	
	/**
	 * Creates a new connection.  Will actually make a database connection.
	 * @param $fetchMode Defaults to associative.  Override for different behaviour
	 */
	function __construct(mixed $host, mixed $port, string $sslmode, string $user, string $password, string $database, int $fetchMode = ADODB_FETCH_ASSOC) {
		$this->conn = ADONewConnection('postgres7');
		$this->conn->setFetchMode($fetchMode);

		// Ignore host if null
		if ($host === null || $host == '')
			if ($port !== null && $port != '')
				$pghost = ':'.$port;
			else
				$pghost = '';
		else
			$pghost = "{$host}:{$port}";

		// Add sslmode to $pghost as needed
                if (($sslmode == 'disable') || ($sslmode == 'allow') || ($sslmode == 'prefer') || ($sslmode == 'require')) {
                        $pghost .= ':'.$sslmode;
                } elseif ($sslmode == 'legacy') {
                        $pghost .= ' requiressl=1';
                }

		$this->conn->connect($pghost, $user, $password, $database);
	}

	/**
	 * Gets the name of the correct database driver to use.  As a side effect,
	 * sets the platform.
	 * @param string $description (return-by-ref) A description of the database and version
	 * @return string|int|null The driver class name (eg. Postgres84), null if version is < 7.4, or a negative int on failure
	 */
	function getDriver(&$description) {

		if ($this->conn->_connectionID !== null) {
			$v = @pg_version($this->conn->_connectionID);
			if (isset($v['server'])) $version = $v['server'];
		}
		
		// If we didn't manage to get the version without a query, query...
		if (!isset($version)) {
			$adodb = new ADODB_base($this->conn);
	
			$sql = "SELECT VERSION() AS version";
			$field = $adodb->selectField($sql, 'version');
	
			// Check the platform, if it's mingw, set it
			if (preg_match('/ mingw /i', $field))
				$this->platform = 'MINGW';
	
			$params = explode(' ', $field);
			if (!isset($params[1])) return -3;
	
			$version = $params[1]; // eg. 8.4.4
		}
		
		$this->pgVersion = $version;
		$description = "PostgreSQL {$version}";

		// Detect major version and choose appropriate database driver
		$major_version = 0;
		if (preg_match('/^([0-9]+)/', $version, $matches)) {
			$major_version = (int)$matches[1];
		}

		if ($major_version >= 14) {
			if ($major_version >= 18) {
				return 'Postgres';
			}
			$className = 'Postgres' . $major_version;
			if (class_exists($className) || file_exists("./classes/database/{$className}.php")) {
				return $className;
			}
			return 'Postgres';
		}

		switch ($major_version) {
			case 13: return 'Postgres13';
			case 12: return 'Postgres12';
			case 11: return 'Postgres11';
			case 10: return 'Postgres10';
		}

		switch (substr($version,0,3)) {
			case '9.6': return 'Postgres96';
			case '9.5': return 'Postgres95';
			case '9.4': return 'Postgres94';
			case '9.3': return 'Postgres93';
			case '9.2': return 'Postgres92';
			case '9.1': return 'Postgres91';
			case '9.0': return 'Postgres90';
			case '8.4': return 'Postgres84';
			case '8.3': return 'Postgres83';
			case '8.2': return 'Postgres82';
			case '8.1': return 'Postgres81';
			case '8.0':
			case '7.5': return 'Postgres80';
			case '7.4': return 'Postgres74';
		}

		/* All <7.4 versions are not supported */
		if ($major_version < 8 && substr($version, 0, 3) !== '7.4') {
			return null;
		}

		// If unknown version, then default to latest driver
		return 'Postgres';

	}

	/** 
	 * Get the last error in the connection
	 * @return string Error string
	 */
	function getLastError() {		
		return pg_last_error($this->conn->_connectionID);
	}
}

?>
