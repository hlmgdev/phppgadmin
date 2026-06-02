<?php

/**
 * PostgreSQL 13 support
 *
 */

include_once('./classes/database/Postgres14.php');

#[AllowDynamicProperties]
class Postgres13 extends Postgres14 {

	public float $major_version = 13;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc13.php');
		return $this->help_page;
	}


	// Capabilities

}
?>
