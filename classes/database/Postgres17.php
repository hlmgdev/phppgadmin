<?php

/**
 * PostgreSQL 17 support
 *
 */

include_once('./classes/database/Postgres.php');

#[AllowDynamicProperties]
class Postgres17 extends Postgres {

	public float $major_version = 17;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc17.php');
		return $this->help_page;
	}

}
?>
