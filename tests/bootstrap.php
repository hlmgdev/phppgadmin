<?php
// Test bootstrap file for phpPgAdmin modern test suite

define('ADODB_DIR', __DIR__ . '/../libraries/adodb');

// Setup global language array
global $lang;
$lang = array();
if (file_exists(__DIR__ . '/../lang/english.php')) {
    include __DIR__ . '/../lang/english.php';
}

// Setup basic global configuration
global $conf;
$conf = array();
if (file_exists(__DIR__ . '/../conf/config.inc.php')) {
    include __DIR__ . '/../conf/config.inc.php';
} elseif (file_exists(__DIR__ . '/../conf/config.inc.php-dist')) {
    include __DIR__ . '/../conf/config.inc.php-dist';
}

// Require classes under test
require_once __DIR__ . '/../libraries/errorhandler.inc.php';
require_once __DIR__ . '/../libraries/adodb/adodb.inc.php';
require_once __DIR__ . '/../classes/database/ADODB_base.php';
require_once __DIR__ . '/../classes/database/Postgres.php';
require_once __DIR__ . '/../classes/database/Postgres17.php';
require_once __DIR__ . '/../classes/database/Postgres16.php';
require_once __DIR__ . '/../classes/database/Postgres15.php';
require_once __DIR__ . '/../classes/database/Postgres14.php';
require_once __DIR__ . '/../classes/database/Postgres13.php';
require_once __DIR__ . '/../classes/database/Connection.php';
require_once __DIR__ . '/../classes/Misc.php';
