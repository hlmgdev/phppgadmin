<?php

/**
 * PostgreSQL 16 support
 *
 */

include_once('./classes/database/Postgres17.php');

#[AllowDynamicProperties]
class Postgres16 extends Postgres17 {

	public float $major_version = 16;

	/**
	 * Constructor
	 * @param $conn The database connection
	 */
	function __construct(mixed $conn) {
		parent::__construct($conn);
	}

	// Help functions

	function getHelpPages(): mixed {
		include_once('./help/PostgresDoc16.php');
		return $this->help_page;
	}

}
?>
