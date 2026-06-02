<?php
	/**
	 * Class to handle basic HTML GUI functions
	 *
	 * $Id: Gui.php,v 1.2 2004/06/07 20:03:22 soranzo Exp $
	 */
	 class GUI {

		/**
		 *Constructor
		 */
		function __construct() {}
		 
		/**
		 * Prints a combox box
		 * @param array<string, string> $arrOptions associative array storing options and values of combo should be Option => Value
		 * @param $szName string to specify the name of the form element
		 * @param bool $bBlankEntry (optional) whether or not we want a blank selection
		 * @param string $szDefault (optional) the default VALUE selected
		 * @param bool $bMultiple (optional) whether or not we want a multi select combo box
		 * @param int $iSize (optional) the size IF a multi select combo
		 * @return string with the generated HTML select box
		 */
		static function printCombo(array &$arrOptions, string $szName, bool $bBlankEntry = true, string $szDefault = '', bool $bMultiple = false, int $iSize = 10): string {
			$htmlOut = '';
			if ($bMultiple) // If multiple select combo
				$htmlOut .= "<select name=\"$szName\" id=\"$szName\" multiple=\"multiple\" size=\"$iSize\">\n";
			else
				$htmlOut .= "<select name=\"$szName\" id=\"$szName\">\n";
			if ($bBlankEntry)
				$htmlOut .= "<option value=\"\"></option>\n";				
			
			foreach ($arrOptions as $curKey => $curVal) {
				$curVal = htmlspecialchars($curVal);
				$curKey = htmlspecialchars($curKey);
				if ($curVal == $szDefault) {			
					$htmlOut .= "<option value=\"$curVal\" selected=\"selected\">$curKey</option>\n";	
				}
				else {
					$htmlOut .= "<option value=\"$curVal\">$curKey</option>\n";	
				}
			}
			$htmlOut .= "</select>\n";

			return $htmlOut;
		}
	 }
?>
