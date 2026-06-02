<?php

/**
 * PostgreSQL 9.3 support
 *
 */

include_once('./classes/database/Postgres94.php');

class Postgres93 extends Postgres94 {

	public float $major_version = 9.3;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc93.php');
		return $this->help_page;
	}

}
?>
