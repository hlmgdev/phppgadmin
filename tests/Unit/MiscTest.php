<?php
use PHPUnit\Framework\TestCase;

class MiscTest extends TestCase {

    private $misc;

    protected function setUp(): void {
        $this->misc = new Misc();
    }

    /**
     * Test printing simple values in printVal
     */
    public function testPrintValSimple() {
        // Test null value representation
        $this->assertSame('', $this->misc->printVal(null));
        $this->assertSame('<i>NULL</i>', $this->misc->printVal(null, null, array('null' => true)));
        $this->assertSame('None', $this->misc->printVal(null, null, array('null' => 'None')));

        // Test normal text html escaping
        $this->assertSame('Hello &amp; World', $this->misc->printVal('Hello & World'));

        // Test int alignment and print
        $this->assertSame("<div style=\"text-align: right\">12345</div>", $this->misc->printVal('12345', 'int4'));
    }

    /**
     * Test printing boolean values
     */
    public function testPrintValBoolean() {
        global $lang;
        $lang['strtrue'] = 'True';
        $lang['strfalse'] = 'False';
        $lang['stryes'] = 'Yes';
        $lang['strno'] = 'No';

        $this->assertSame("<div style=\"text-align: center\">True</div>", $this->misc->printVal('t', 'bool'));
        $this->assertSame("<div style=\"text-align: center\">False</div>", $this->misc->printVal('f', 'bool'));
        $this->assertSame("<div style=\"text-align: center\">Yes</div>", $this->misc->printVal('t', 'yesno'));
        $this->assertSame("<div style=\"text-align: center\">No</div>", $this->misc->printVal('f', 'yesno'));
    }

    /**
     * Test recursive slash stripping in stripVar
     */
    public function testStripVar() {
        // Test single string
        $val = "Hello\\' World";
        $this->misc->stripVar($val);
        $this->assertSame("Hello' World", $val);

        // Test array
        $arr = array(
            "key1\\'" => "val1\\'",
            "key2" => array("subkey\\'" => "subval\\'")
        );
        $this->misc->stripVar($arr);
        $this->assertEquals(array(
            "key1'" => "val1'",
            "key2" => array("subkey'" => "subval'")
        ), $arr);
    }
}
