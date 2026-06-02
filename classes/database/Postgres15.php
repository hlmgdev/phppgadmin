<?php

/**
 * PostgreSQL 15 support
 *
 */

include_once('./classes/database/Postgres16.php');

#[AllowDynamicProperties]
class Postgres15 extends Postgres16 {

	public float $major_version = 15;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc15.php');
		return $this->help_page;
	}

}
?>
