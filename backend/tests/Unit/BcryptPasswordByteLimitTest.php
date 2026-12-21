<?php

namespace Tests\Unit;

use App\Rules\BcryptPasswordByteLimit;
use PHPUnit\Framework\TestCase;

class BcryptPasswordByteLimitTest extends TestCase
{
    public function test_it_accepts_passwords_at_the_bcrypt_byte_limit(): void
    {
        $failures = [];

        (new BcryptPasswordByteLimit)->validate(
            'password',
            str_repeat("\xC3\xA9", 36),
            static function (string $message) use (&$failures): void {
                $failures[] = $message;
            },
        );

        $this->assertSame([], $failures);
    }

    public function test_it_rejects_passwords_over_the_bcrypt_byte_limit(): void
    {
        $failures = [];

        (new BcryptPasswordByteLimit)->validate(
            'password',
            str_repeat("\xC3\xA9", 37),
            static function (string $message) use (&$failures): void {
                $failures[] = $message;
            },
        );

        $this->assertSame(['The :attribute must not exceed 72 bytes.'], $failures);
    }
}
