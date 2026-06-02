<?php

/**
 * Really simple RecordSet to allow printTable of arrays.
 *
 * $Id: ArrayRecordSet.php,v 1.3 2007/01/10 01:46:28 soranzo Exp $
 */
class ArrayRecordSet {

	/** @var array<int|string, mixed> */
	public array $_array;
	public int $_count;
	public bool $EOF = false;
	public mixed $fields;

	/** @param array<int|string, mixed> $data */
	function __construct(array $data) {
		$this->_array = $data;
		$this->_count = count($this->_array);
		$this->fields = reset($this->_array);
		if ($this->fields === false) $this->EOF = true;
	}
	
	function recordCount(): int {
		return $this->_count;
	}

	function moveNext(): void {
		$this->fields = next($this->_array);
		if ($this->fields === false) $this->EOF = true;
	}
}

?>
