<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schedule;
use Tests\TestCase;

class ApiArchitectureTest extends TestCase
{
    public function test_expired_sanctum_tokens_are_scheduled_for_pruning(): void
    {
        $pruneEvent = collect(Schedule::events())->first(
            static fn ($event): bool => str_contains($event->command ?? '', 'sanctum:prune-expired'),
        );

        $this->assertNotNull($pruneEvent);
        $this->assertSame('0 0 * * *', $pruneEvent->expression);
        $this->assertStringContainsString('--hours=24', $pruneEvent->command);
    }

    public function test_versioned_api_allows_the_configured_frontend_origin(): void
    {
        $this->call('OPTIONS', '/api/v1/auth/me', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:5173',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'GET',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'authorization,accept',
        ])
            ->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    }

    public function test_authenticated_api_routes_use_the_api_rate_limiter(): void
    {
        $dashboardRoute = Route::getRoutes()->getByName('dashboard');

        $this->assertNotNull($dashboardRoute);
        $middleware = array_merge(
            $dashboardRoute->middleware(),
            $dashboardRoute->gatherMiddleware(),
        );
        $this->assertTrue(
            in_array('throttle:api', $middleware, true)
            || in_array(ThrottleRequests::class.':api', $middleware, true),
        );
    }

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
