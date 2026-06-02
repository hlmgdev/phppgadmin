<?php

/**
 * PostgreSQL 14 support
 *
 */

include_once('./classes/database/Postgres15.php');

#[AllowDynamicProperties]
class Postgres14 extends Postgres15 {

	public float $major_version = 14;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc14.php');
		return $this->help_page;
	}

}
?>
