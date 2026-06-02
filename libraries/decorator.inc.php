<?php
// $Id: decorator.inc.php,v 1.8 2007/04/05 11:09:38 mr-russ Exp $

// This group of functions and classes provides support for
// resolving values in a lazy manner (ie, as and when required)
// using the Decorator pattern.

###TODO: Better documentation!!!

// Construction functions:

function field(string $fieldName, mixed $default = null): FieldDecorator {
	return new FieldDecorator($fieldName, $default);
}

/** @return ArrayMergeDecorator */
function merge(/* ... */) {
	return new ArrayMergeDecorator(func_get_args());
}

/** @return ConcatDecorator */
function concat(/* ... */) {
	return new ConcatDecorator(func_get_args());
}

function callback(callable $callback, mixed $params = null): CallbackDecorator {
	return new CallbackDecorator($callback, $params);
}

function ifempty(mixed $value, mixed $empty, mixed $full = null): IfEmptyDecorator {
	return new IfEmptyDecorator($value, $empty, $full);
}

function url(mixed $base, mixed $vars = null /* ... */): UrlDecorator {
	// If more than one array of vars is given,
	// use an ArrayMergeDecorator to have them merged
	// at value evaluation time.
	if (func_num_args() > 2) {
		$v = func_get_args();
		array_shift($v);
		return new UrlDecorator($base, new ArrayMergeDecorator($v));
	}
	return new UrlDecorator($base, $vars);
}

function replace(mixed $str, mixed $params): replaceDecorator {
	return new replaceDecorator($str, $params);
}

// Resolving functions:

function value(mixed &$var, mixed &$fields, ?string $esc = null): mixed {
	if (is_a($var, 'Decorator')) {
		$val = $var->value($fields);
	} else {
		$val =& $var;
	}

	if (is_string($val)) {
		switch($esc) {
			case 'xml':
				return strtr($val, array(
					'&' => '&amp;',
					"'" => '&apos;', '"' => '&quot;',
					'<' => '&lt;', '>' => '&gt;'
				));
			case 'html':
				return htmlentities($val, ENT_COMPAT, 'UTF-8');
			case 'url':
				return urlencode($val);
		}
	}
	return $val;
}

function value_xml(mixed &$var, mixed &$fields): mixed {
	return value($var, $fields, 'xml');
}

function value_xml_attr(string $attr, mixed &$var, mixed &$fields): string {
	$val = value($var, $fields, 'xml');
	if (!empty($val))
		return " {$attr}=\"{$val}\"";
	else
		return '';
}

function value_url(mixed &$var, mixed &$fields): mixed {
	return value($var, $fields, 'url');
}

// Underlying classes:

class Decorator
{
	public mixed $v;

	function __construct(mixed $value) {
		$this->v = $value;
	}

	function value(mixed $fields): mixed {
		return $this->v;
	}
}

class FieldDecorator extends Decorator
{
	public string $f;
	public mixed $d;

	function __construct(string $fieldName, mixed $default = null) {
		$this->f = $fieldName;
		if ($default !== null) $this->d = $default;
	}

	function value(mixed $fields): mixed {
		return isset($fields[$this->f]) ? value($fields[$this->f], $fields) : (isset($this->d) ? $this->d : null);
	}
}

class ArrayMergeDecorator extends Decorator
{
	/** @var array<int, mixed> */
	public array $m;

	/** @param array<int, mixed> $arrays */
	function __construct(array $arrays) {
		$this->m = $arrays;
	}

	/** @return array<int|string, mixed> */
	function value(mixed $fields): array {
		$accum = array();
		foreach($this->m as $var) {
			$accum = array_merge($accum, value($var, $fields));
		}
		return $accum;
	}
}

class ConcatDecorator extends Decorator
{
	/** @var array<int, mixed> */
	public array $c;

	/** @param array<int, mixed> $values */
	function __construct(array $values) {
		$this->c = $values;
	}

	function value(mixed $fields): string {
		$accum = '';
		foreach($this->c as $var) {
			$accum .= value($var, $fields);
		}
		return trim($accum);
	}
}

class CallbackDecorator extends Decorator
{
	public mixed $fn;
	public mixed $p;

	function __construct(callable $callback, mixed $param = null) {
		$this->fn = $callback;
		$this->p = $param;
	}

	function value(mixed $fields): mixed {
		return call_user_func($this->fn, $fields, $this->p);
	}
}

class IfEmptyDecorator extends Decorator
{
	public mixed $e;
	public mixed $f;

	function __construct(mixed $value, mixed $empty, mixed $full = null) {
		$this->v = $value;
		$this->e = $empty;
		if ($full !== null) $this->f = $full;
	}

	function value(mixed $fields): mixed {
		$val = value($this->v, $fields);
		if (empty($val))
			return value($this->e, $fields);
		else
			return isset($this->f) ? value($this->f, $fields) : $val;
	}
}

class UrlDecorator extends Decorator
{
	public mixed $b;
	public mixed $q;

	function __construct(mixed $base, mixed $queryVars = null) {
		$this->b = $base;
		if ($queryVars !== null)
			$this->q = $queryVars;
	}

	function value(mixed $fields): string {
		$url = value($this->b, $fields);

		if ($url === false) return '';

		if (!empty($this->q)) {
			$queryVars = value($this->q, $fields);

			$sep = '?';
			foreach ($queryVars as $var => $value) {
				$url .= $sep . value_url($var, $fields) . '=' . value_url($value, $fields);
				$sep = '&';
			}
		}
		return $url;
	}
}

class replaceDecorator extends Decorator
{
	public mixed $s;
	public mixed $p;

	function __construct(mixed $str, mixed $params) {
		$this->s = $str;
		$this->p = $params;
	}

	function value(mixed $fields): string {
		$str = $this->s;
		foreach ($this->p as $k => $v) {
			$str = str_replace($k, value($v, $fields), $str);
		}
		return $str;
	}
}
?>
