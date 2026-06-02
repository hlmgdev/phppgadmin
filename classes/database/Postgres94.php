<?php

/**
 * PostgreSQL 9.4 support
 *
 */

include_once('./classes/database/Postgres95.php');

class Postgres94 extends Postgres95 {

	public float $major_version = 9.4;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc94.php');
		return $this->help_page;
	}

}
?>
