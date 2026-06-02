<?php

/**
*  XHtmlSimpleElement 
* 
*  Used to generate Xhtml-Code for simple xhtml elements 
*  (i.e. elements, that can't contain child elements)
* 
* 
*  @author	Felix Meinhold
* 
*/
class XHtmlSimpleElement {
	public string $_element;
	/** @var array<int, mixed> */
	public array $_siblings = array();
	public string $_htmlcode = '';
	/** @var array<string, string> */
	public array $_attributes = array();

	
	/**
	* Constructor
	*/
	function __construct() {

		$this->_element = $this->is_element();
		
	}

	function set_style(string $style): void {
		$this->set_attribute('style', $style);
	}

	function set_class(string $class): void {
		$this->set_attribute('class', $class);
	}

	
	function is_element(): string {
		return str_replace('xhtml_', '', strtolower(get_class($this)));
	}

	/**
	* Private function generates xhtml
	* @access private	
	*/
	function _html(): string {
		$this->_htmlcode = "<";
		foreach ($this->_attributes as $attribute => $value) {
			if (!empty($value)) $this->_htmlcode .= " {$attribute}=\"{$value}\"";
		}
		$this->_htmlcode .= "/>";
		
		return $this->_htmlcode;
	}
	
   /**
    * Returns xhtml code
    *  
    */
	function fetch(): string {
		return $this->_html();
	}

	function show(): void {
		echo $this->fetch();
	}

	function set_attribute(string $attr, string $value): void {
		$this->_attributes[$attr] = $value;
	}


}

/**
*  XHtmlElement 
* 
*  Used to generate Xhtml-Code for xhtml elements 
*  that can contain child elements
* 
* 
*/
class XHtmlElement extends XHtmlSimpleElement {
	public ?string $_text = null;
	public string $_htmlcode = '';
	/** @var array<int, XHtmlSimpleElement> */
	public array $_siblings = array();

	function __construct(?string $text = null) {
		parent::__construct();
		
		if ($text) $this->set_text($text);
	}

   /*
	* Adds an xhtml child to element
	* 
	* @param	XHtmlElement 	The element to become a child of element
	*/
	function add(mixed &$object): void {
		array_push($this->_siblings, $object);
	}


 	/*
	* The CDATA section of Element
	* 
	* @param	string	Text
	*/
	function set_text(?string $text): void {
		if ($text) $this->_text = htmlspecialchars($text);
	}

	function fetch(): string {
		return $this->_html();
	}

	function _html(): string {

		$this->_htmlcode = "<{$this->_element}";
		foreach ($this->_attributes as $attribute =>$value) {
			if (!empty($value))	$this->_htmlcode .= " {$attribute} =\"{$value}\"";
		}
		$this->_htmlcode .= ">";

		
		if ($this->_text) { 
			$this->_htmlcode .= $this->_text;
		}
	
		foreach ($this->_siblings as $obj) {
			$this->_htmlcode .= $obj->fetch();
		}		

		$this->_htmlcode .= "</{$this->_element}>";
		
		return $this->_htmlcode;
	}

	/*
	* Returns siblings of Element
	* 
	*/
	/** @return array<int, XHtmlSimpleElement> */
	function get_siblings(): array {
		return $this->_siblings;
	}

	function has_siblings(): bool {
		return (count($this->_siblings) != 0);
	}
}

class XHTML_Button extends XHtmlElement {
	function __construct(string $name, ?string $text = null) {
		parent::__construct();
		
		$this->set_attribute("name", $name);
		
		if ($text) $this->set_text($text);
	}
}


class XHTML_Option extends XHtmlElement {
	function __construct(string $text, ?string $value = null) {
		parent::__construct();
		$this->set_text($text);
		if ($value !== null) $this->set_attribute("value", $value);
	}
}


class XHTML_Select extends XHtmlElement {
	/** @var array<int|string, mixed>|null */
	public ?array $_data = null;

	function __construct(string $name, bool $multiple = false, ?int $size = null) {
		parent::__construct();					

		$this->set_attribute("name", $name);
		if ($multiple) $this->set_attribute("multiple","multiple");
		if ($size) $this->set_attribute("size", (string) $size);
		
		
	}
	
	function set_data(mixed &$data, string $delim = ','): void {
		switch (gettype($data)) {
			case "string":
				$this->_data = explode($delim, $data);
				break;
			case "array":
				$this->_data = $data;
				break;
				
			default:
				break;
		}
	}
	
	function fetch(): string {
		if (isset($this->_data) && $this->_data) {
			foreach ($this->_data as $value) { $option = new XHTML_Option($value); $this->add($option); }
		}
		return parent::fetch();
	}
	
}


?>
