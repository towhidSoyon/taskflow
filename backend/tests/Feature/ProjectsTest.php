<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProjectsTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_create_a_project(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $this->authenticateAs($user)
            ->postJson('/api/v1/projects', [
                'name' => 'Website launch',
                'description' => 'Prepare the release',
                'color' => '#2563EB',
                'user_id' => $otherUser->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.user_id', $user->id)
            ->assertJsonPath('data.name', 'Website launch')
            ->assertJsonPath('data.description', 'Prepare the release')
            ->assertJsonPath('data.color', '#2563EB')
            ->assertJsonPath('data.tasks_count', 0);

        $this->assertDatabaseHas('projects', [
            'user_id' => $user->id,
            'name' => 'Website launch',
        ]);
        $this->assertDatabaseMissing('projects', [
            'user_id' => $otherUser->id,
            'name' => 'Website launch',
        ]);
    }

    public function test_project_creation_validates_name_and_color(): void
    {
        $user = User::factory()->create();

        $this->authenticateAs($user)
            ->postJson('/api/v1/projects', [
                'name' => '',
                'color' => 'blue',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'color']);

        $this->assertDatabaseCount('projects', 0);
    }

    public function test_user_can_list_only_their_paginated_projects(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        foreach (range(1, 12) as $number) {
            $user->projects()->create(['name' => 'Project '.$number]);
        }

        $otherUser->projects()->create(['name' => 'Another user project']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects?per_page=5&page=2')
            ->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.total', 12)
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 2)
            ->assertDontSee('Another user project');
    }

    public function test_user_can_search_their_projects_by_name_or_description(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $user->projects()->create([
            'name' => 'Website',
            'description' => 'Customer portal redesign',
        ]);
        $user->projects()->create(['name' => 'Mobile app']);
        $otherUser->projects()->create(['name' => 'Website private project']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects?search=portal')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Website');

        $this->getJson('/api/v1/projects?search=Website')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Website');
    }

    public function test_user_can_view_their_project(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects/'.$project->id)
            ->assertOk()
            ->assertJsonPath('data.id', $project->id)
            ->assertJsonPath('data.user_id', $user->id)
            ->assertJsonPath('data.name', 'Website');
    }

    public function test_project_responses_include_their_task_count(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $project->tasks()->create(['title' => 'First task']);
        $project->tasks()->create(['title' => 'Second task']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects/'.$project->id)
            ->assertOk()
            ->assertJsonPath('data.tasks_count', 2);
    }

    public function test_user_can_update_their_project(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $project = $user->projects()->create([
            'name' => 'Old name',
            'description' => 'Old description',
            'color' => '#111111',
        ]);

        $this->authenticateAs($user)
            ->putJson('/api/v1/projects/'.$project->id, [
                'name' => 'New name',
                'description' => null,
                'color' => '#ABCDEF',
                'user_id' => $otherUser->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.user_id', $user->id)
            ->assertJsonPath('data.name', 'New name')
            ->assertJsonPath('data.description', null)
            ->assertJsonPath('data.color', '#ABCDEF');

        $this->assertDatabaseHas('projects', [
            'id' => $project->id,
            'user_id' => $user->id,
            'name' => 'New name',
            'description' => null,
        ]);
    }

    public function test_project_updates_validate_supplied_fields(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Original']);

        $this->authenticateAs($user)
            ->putJson('/api/v1/projects/'.$project->id, [
                'name' => '',
                'color' => '#12',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'color']);

        $this->assertDatabaseHas('projects', [
            'id' => $project->id,
            'name' => 'Original',
        ]);
    }

    public function test_user_can_delete_their_project(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'To delete']);

        $this->authenticateAs($user)
            ->deleteJson('/api/v1/projects/'.$project->id)
            ->assertOk()
            ->assertJsonPath('data.message', 'Project deleted successfully.');

        $this->assertDatabaseMissing('projects', ['id' => $project->id]);
    }

    public function test_user_cannot_access_or_modify_another_users_project(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $project = $owner->projects()->create(['name' => 'Private project']);

        $this->authenticateAs($otherUser)
            ->getJson('/api/v1/projects/'.$project->id)
            ->assertNotFound();

        $this->putJson('/api/v1/projects/'.$project->id, ['name' => 'Changed'])
            ->assertNotFound();

        $this->deleteJson('/api/v1/projects/'.$project->id)
            ->assertNotFound();

        $this->assertDatabaseHas('projects', [
            'id' => $project->id,
            'user_id' => $owner->id,
            'name' => 'Private project',
        ]);
    }

    public function test_project_endpoints_require_authentication(): void
    {
        $this->getJson('/api/v1/projects')->assertUnauthorized();

        $this->postJson('/api/v1/projects', ['name' => 'Unauthenticated'])
            ->assertUnauthorized();
    }

    private function authenticateAs(User $user): static
    {
        return $this->withToken($user->createToken('projects-test')->plainTextToken);
    }
}
