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

    /**
     * Test inisizeToBytes float parsing and casts (PHP 8.4+)
     */
    public function testInisizeToBytes() {
        // Test parsing megabytes
        $mb = $this->misc->inisizeToBytes('10m');
        $this->assertSame(10485760.0, $mb);
        $this->assertIsFloat($mb);

        // Test parsing kilobytes
        $kb = $this->misc->inisizeToBytes('5k');
        $this->assertSame(5120.0, $kb);
        $this->assertIsFloat($kb);

        // Test parsing bytes
        $b = $this->misc->inisizeToBytes('256b');
        $this->assertSame(256.0, $b);
        $this->assertIsFloat($b);

        // Test parsing invalid
        $this->assertFalse($this->misc->inisizeToBytes('invalid'));
        $this->assertFalse($this->misc->inisizeToBytes(12345));
    }

    /**
     * Test getServerInfo null-safety to prevent 'Using null as an array offset is deprecated' (PHP 8.1+)
     */
    public function testGetServerInfoNullSafe() {
        // Clear request and session to simulate fresh tree load
        unset($_REQUEST['server']);
        $_SESSION = array();

        // Calling with null when no connection exists should return null safely
        $this->assertNull($this->misc->getServerInfo(null));

        // Call with a specific server to test session retrieve
        $_SESSION['webdbLogin']['localhost:5432:allow'] = array('username' => 'postgres', 'password' => 'secret');
        $serverInfo = $this->misc->getServerInfo('localhost:5432:allow');
        $this->assertEquals(array('username' => 'postgres', 'password' => 'secret'), $serverInfo);
    }
}
