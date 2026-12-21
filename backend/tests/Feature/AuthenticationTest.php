<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_and_receives_a_sanctum_token(): void
    {
        $response = $this->postJson('/api/v1/auth/register', $this->registrationData());

        $response
            ->assertCreated()
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.user.email', 'ada@example.com')
            ->assertJsonMissingPath('data.user.password')
            ->assertJsonStructure(['data' => ['access_token', 'user' => ['id', 'name', 'email']]]);

        $user = User::query()->where('email', 'ada@example.com')->firstOrFail();

        $this->assertTrue(Hash::check('correct-horse-battery-staple', $user->password));
        $this->assertDatabaseHas('personal_access_tokens', [
            'tokenable_id' => $user->id,
            'name' => 'taskflow-api',
        ]);
    }

    public function test_registration_rejects_duplicate_email_addresses(): void
    {
        User::factory()->create(['email' => 'ada@example.com']);

        $this->postJson('/api/v1/auth/register', array_replace(
            $this->registrationData(),
            ['email' => 'ADA@EXAMPLE.COM'],
        ))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        $this->assertDatabaseCount('users', 1);
    }

    public function test_registration_validates_required_fields_and_password_confirmation(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => '',
            'email' => 'not-an-email',
            'password' => 'short',
            'password_confirmation' => 'different',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_registration_and_login_reject_passwords_over_the_bcrypt_byte_limit(): void
    {
        $longPassword = str_repeat("\xC3\xA9", 37);

        $this->postJson('/api/v1/auth/register', array_replace(
            $this->registrationData(),
            [
                'password' => $longPassword,
                'password_confirmation' => $longPassword,
            ],
        ))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'ada@example.com',
            'password' => $longPassword,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
    }

    public function test_login_rejects_invalid_credentials_without_issuing_a_token(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct-horse-battery-staple',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'ada@example.com',
            'password' => 'incorrect-password',
        ])
            ->assertUnauthorized()
            ->assertJson(['message' => 'Invalid email or password.']);

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_user_can_log_in_and_receives_a_sanctum_token(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct-horse-battery-staple',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'ADA@EXAMPLE.COM',
            'password' => 'correct-horse-battery-staple',
        ])
            ->assertOk()
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.user.email', 'ada@example.com')
            ->assertJsonStructure(['data' => ['access_token', 'user']]);

        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_authenticated_user_can_access_profile_with_a_bearer_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('profile-test')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonMissingPath('data.password');
    }

    public function test_profile_requires_a_valid_bearer_token(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();

        $this->withToken('invalid-token')
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();
    }

    public function test_logout_revokes_the_current_access_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('logout-test');
        $plainTextToken = $token->plainTextToken;

        $this->withToken($plainTextToken)
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('data.message', 'Successfully logged out.');

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $token->accessToken->id,
        ]);

        Auth::forgetGuards();

        $this->withToken($plainTextToken)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();
    }

    /**
     * @return array{name: string, email: string, password: string, password_confirmation: string}
     */
    private function registrationData(): array
    {
        return [
            'name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
            'password' => 'correct-horse-battery-staple',
            'password_confirmation' => 'correct-horse-battery-staple',
        ];
    }
}
