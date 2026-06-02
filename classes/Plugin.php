<?php
#[AllowDynamicProperties]
abstract class Plugin {

	/** @var string */
	public $name;
	/** @var array<string, mixed>|null */
	public $lang;
	/** @var array<string, mixed>|null */
	public $conf;

	/**
	 * Constructor
	 * Register the plugin's functions in hooks of PPA.
	 * @param $language Current phpPgAdmin language.
	 */
	function __construct(string $language) {
		// Set the plugin's language
		$plugin_directory = "plugins/". $this->get_name();

		if (file_exists("{$plugin_directory}/lang")) {
			$plugin_lang = array();
			if (file_exists("{$plugin_directory}/lang/english.php")) {
				require_once("{$plugin_directory}/lang/english.php");
			}

			if (file_exists("{$plugin_directory}/lang/{$language}.php")) {
				include_once("{$plugin_directory}/lang/{$language}.php");
			}

			$this->lang = $plugin_lang;
		}

		if (file_exists("{$plugin_directory}/conf/config.inc.php")) {
			$plugin_conf = array();
			include_once("{$plugin_directory}/conf/config.inc.php");
			$this->conf = $plugin_conf;
		}
	}

	/** @return array<string, mixed> */
	abstract function get_hooks(): array;

	/** @return array<int, string> */
	abstract function get_actions(): array;

	/**
	 * In some page (display, sql, ...), a "return" link will show up if
	 * $_GET['return'] = 'plugin' is given. The "get_subject_params" method
	 * of the plugin designated by $_GET['plugin'] is then called to add needed
	 * parameters in the href URL.
	 * This method can returns parameters based on context from $_REQUEST. See
	 * plugin Report as example.
	 *
	 * @returns an associative of parameter_name => value
	 */
	/** @return array<string, mixed> */
	function get_subject_params(): array {
		$vars = array();
		return $vars;
	}

	/**
	 * Get the plugin name, that will be used as identification
	 * @return string The plugin name
	 */
	function get_name() {
		return $this->name;
	}

	/**
	 * Returns the structure suitable for the method $misc->icon() to print
	 * the given icon.
	 * @param $img - The icon name
	 * @return array<int, string> The information suitable for the method $misc->icon()
	 */
	function icon(string $img): array {
		return array($this->name, $img);
	}
}
?>
