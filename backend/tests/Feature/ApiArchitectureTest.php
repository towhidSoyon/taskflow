<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ApiArchitectureTest extends TestCase
{
    public function test_versioned_api_authentication_errors_are_json(): void
    {
        $this->get('/api/v1/auth/me', ['Accept' => 'text/html'])
            ->assertUnauthorized()
            ->assertJsonStructure(['message']);
    }

    public function test_authenticated_user_endpoint_uses_an_api_resource(): void
    {
        $user = User::factory()->make();

        $this->actingAs($user)
            ->get('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.email', $user->email);
    }

    public function test_versioned_api_validation_errors_use_the_standard_json_shape(): void
    {
        Route::post('/api/v1/testing/validation', function (Request $request): void {
            $request->validate(['name' => ['required']]);
        });

        $this->post('/api/v1/testing/validation', [], ['Accept' => 'text/html'])
            ->assertUnprocessable()
            ->assertJsonStructure(['message', 'errors' => ['name']]);
    }

    public function test_unexpected_api_errors_do_not_expose_exception_details(): void
    {
        Route::get('/api/v1/testing/failure', function (): never {
            throw new \RuntimeException('Sensitive internal detail.');
        });

        $this->getJson('/api/v1/testing/failure')
            ->assertInternalServerError()
            ->assertJson(['message' => 'An unexpected error occurred.'])
            ->assertDontSee('Sensitive internal detail.');
    }
}
