<?php

use PHPUnit\Framework\TestCase;

/**
 * Tests for Postgres::clean() and Postgres::fieldClean()
 *
 * These methods were modified during PHPStan level 6 migration to add
 * explicit null guards (returning '' for null input) and typed signatures.
 * Tests document and protect this behavior.
 */
class PostgresCleanTest extends TestCase
{
    private Postgres $postgres;

    protected function setUp(): void
    {
        $connStub = $this->createStub(ConnectionTestADODBStub::class);
        $connStub->_connectionID = null;
        $this->postgres = new Postgres($connStub);
    }

    // --- fieldClean() tests (no pg connection needed) ---

    public function testFieldCleanNullReturnsEmptyString(): void
    {
        $str = null;
        $result = $this->postgres->fieldClean($str);
        $this->assertSame('', $result);
        // Reference is NOT mutated on null (early return)
        $this->assertNull($str);
    }

    public function testFieldCleanEscapesDoubleQuotes(): void
    {
        $str = 'my"table';
        $result = $this->postgres->fieldClean($str);
        $this->assertSame('my""table', $result);
        $this->assertSame('my""table', $str); // mutated by reference
    }

    public function testFieldCleanNoSpecialCharsUnchanged(): void
    {
        $str = 'mytable';
        $result = $this->postgres->fieldClean($str);
        $this->assertSame('mytable', $result);
    }

    public function testFieldCleanMultipleDoubleQuotes(): void
    {
        $str = '"quoted"';
        $result = $this->postgres->fieldClean($str);
        $this->assertSame('""quoted""', $result);
    }

    // --- clean() null guard (no pg connection needed) ---

    public function testCleanNullReturnsEmptyString(): void
    {
        $str = null;
        $result = $this->postgres->clean($str);
        $this->assertSame('', $result);
        // Reference is NOT mutated on null (early return)
        $this->assertNull($str);
    }
}
