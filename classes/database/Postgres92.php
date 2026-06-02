<?php

/**
 * PostgreSQL 9.2 support
 *
 */

include_once('./classes/database/Postgres93.php');

class Postgres92 extends Postgres93 {

	public float $major_version = 9.2;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc92.php');
		return $this->help_page;
	}

}
?>
