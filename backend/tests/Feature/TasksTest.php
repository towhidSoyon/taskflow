<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TasksTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_create_a_task_in_their_project(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $otherProject = $user->projects()->create(['name' => 'Mobile app']);

        $this->authenticateAs($user)
            ->postJson('/api/v1/projects/'.$project->id.'/tasks', [
                'title' => 'Prepare release',
                'project_id' => $otherProject->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.project_id', $project->id)
            ->assertJsonPath('data.title', 'Prepare release')
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.priority', 'medium')
            ->assertJsonPath('data.due_date', null);

        $this->assertDatabaseHas('tasks', [
            'project_id' => $project->id,
            'title' => 'Prepare release',
            'status' => 'pending',
            'priority' => 'medium',
        ]);
        $this->assertDatabaseMissing('tasks', [
            'project_id' => $otherProject->id,
            'title' => 'Prepare release',
        ]);
    }

    public function test_user_can_list_tasks_with_status_priority_due_date_and_search_filters(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $otherProject = $otherUser->projects()->create(['name' => 'Other']);

        $matchingTask = $project->tasks()->create([
            'title' => 'Launch checklist',
            'description' => 'Release preparation',
            'status' => 'in_progress',
            'priority' => 'high',
            'due_date' => '2026-06-15',
        ]);
        $project->tasks()->create([
            'title' => 'Different status',
            'status' => 'pending',
            'priority' => 'high',
            'due_date' => '2026-06-15',
        ]);
        $project->tasks()->create([
            'title' => 'Different priority',
            'status' => 'in_progress',
            'priority' => 'low',
            'due_date' => '2026-06-15',
        ]);
        $project->tasks()->create([
            'title' => 'Outside date range',
            'status' => 'in_progress',
            'priority' => 'high',
            'due_date' => '2026-07-01',
        ]);
        $otherProject->tasks()->create([
            'title' => 'Release preparation',
            'status' => 'in_progress',
            'priority' => 'high',
            'due_date' => '2026-06-15',
        ]);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects/'.$project->id.'/tasks?status=in_progress&priority=high&due_date_from=2026-06-01&due_date_to=2026-06-30&search=Release&sort=priority&direction=desc')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $matchingTask->id)
            ->assertJsonPath('data.0.due_date', '2026-06-15');

        $this->getJson('/api/v1/projects/'.$project->id.'/tasks?search=Launch')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $matchingTask->id);
    }

    public function test_task_listing_supports_exact_due_date_sorting_and_pagination(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);

        $project->tasks()->create(['title' => 'C task', 'due_date' => '2026-05-01']);
        $project->tasks()->create(['title' => 'A task', 'due_date' => '2026-05-01']);
        $project->tasks()->create(['title' => 'B task', 'due_date' => '2026-06-01']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects/'.$project->id.'/tasks?due_date=2026-05-01&sort=title&direction=asc&per_page=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'A task')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.current_page', 1);
    }

    public function test_task_listing_sorts_priorities_by_severity(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $project->tasks()->create(['title' => 'Low', 'priority' => 'low']);
        $project->tasks()->create(['title' => 'Medium', 'priority' => 'medium']);
        $project->tasks()->create(['title' => 'High', 'priority' => 'high']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects/'.$project->id.'/tasks?sort=priority&direction=desc')
            ->assertOk()
            ->assertJsonPath('data.0.priority', 'high')
            ->assertJsonPath('data.1.priority', 'medium')
            ->assertJsonPath('data.2.priority', 'low');
    }

    public function test_user_can_view_a_task_in_their_project(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $task = $project->tasks()->create(['title' => 'Review design']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/tasks/'.$task->id)
            ->assertOk()
            ->assertJsonPath('data.id', $task->id)
            ->assertJsonPath('data.project_id', $project->id)
            ->assertJsonPath('data.title', 'Review design');
    }

    public function test_user_can_update_a_task(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $task = $project->tasks()->create(['title' => 'Review design']);

        $this->authenticateAs($user)
            ->putJson('/api/v1/tasks/'.$task->id, [
                'title' => 'Finalize design',
                'description' => 'Approved by product',
                'status' => 'in_progress',
                'priority' => 'high',
                'due_date' => '2026-08-20',
                'project_id' => 99999,
            ])
            ->assertOk()
            ->assertJsonPath('data.project_id', $project->id)
            ->assertJsonPath('data.title', 'Finalize design')
            ->assertJsonPath('data.status', 'in_progress')
            ->assertJsonPath('data.priority', 'high')
            ->assertJsonPath('data.due_date', '2026-08-20');

        $this->assertDatabaseHas('tasks', [
            'id' => $task->id,
            'project_id' => $project->id,
            'title' => 'Finalize design',
        ]);
    }

    public function test_user_can_change_task_status(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $task = $project->tasks()->create(['title' => 'Review design']);

        $this->authenticateAs($user)
            ->patchJson('/api/v1/tasks/'.$task->id.'/status', ['status' => 'completed'])
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');

        $this->assertDatabaseHas('tasks', [
            'id' => $task->id,
            'status' => 'completed',
        ]);
    }

    public function test_user_can_delete_a_task(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $task = $project->tasks()->create(['title' => 'Remove later']);

        $this->authenticateAs($user)
            ->deleteJson('/api/v1/tasks/'.$task->id)
            ->assertOk()
            ->assertJsonPath('data.message', 'Task deleted successfully.');

        $this->assertDatabaseMissing('tasks', ['id' => $task->id]);
    }

    public function test_task_requests_validate_enum_values_dates_and_pagination(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);

        $this->authenticateAs($user)
            ->postJson('/api/v1/projects/'.$project->id.'/tasks', [
                'title' => '',
                'status' => 'blocked',
                'priority' => 'urgent',
                'due_date' => 'not-a-date',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'status', 'priority', 'due_date']);

        $this->getJson('/api/v1/projects/'.$project->id.'/tasks?per_page=1000&sort=unknown')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page', 'sort']);
    }

    public function test_task_date_range_must_be_ordered(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);

        $this->authenticateAs($user)
            ->getJson('/api/v1/projects/'.$project->id.'/tasks?due_date_from=2026-07-01&due_date_to=2026-06-01')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['due_date_to']);
    }

    public function test_user_cannot_list_or_create_tasks_in_another_users_project(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $project = $owner->projects()->create(['name' => 'Private']);

        $this->authenticateAs($otherUser)
            ->getJson('/api/v1/projects/'.$project->id.'/tasks')
            ->assertNotFound();

        $this->postJson('/api/v1/projects/'.$project->id.'/tasks', ['title' => 'Intrusion'])
            ->assertNotFound();

        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_user_cannot_access_or_modify_another_users_task(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $project = $owner->projects()->create(['name' => 'Private']);
        $task = $project->tasks()->create(['title' => 'Private task']);

        $this->authenticateAs($otherUser)
            ->getJson('/api/v1/tasks/'.$task->id)
            ->assertNotFound();

        $this->putJson('/api/v1/tasks/'.$task->id, ['title' => 'Changed'])
            ->assertNotFound();

        $this->patchJson('/api/v1/tasks/'.$task->id.'/status', ['status' => 'completed'])
            ->assertNotFound();

        $this->deleteJson('/api/v1/tasks/'.$task->id)
            ->assertNotFound();

        $this->assertDatabaseHas('tasks', [
            'id' => $task->id,
            'project_id' => $project->id,
            'title' => 'Private task',
        ]);
    }

    public function test_task_routes_require_authentication(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);

        $this->getJson('/api/v1/projects/'.$project->id.'/tasks')->assertUnauthorized();
        $this->postJson('/api/v1/projects/'.$project->id.'/tasks', ['title' => 'Task'])
            ->assertUnauthorized();
    }

    public function test_deleting_a_project_cascades_to_its_tasks(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Website']);
        $task = $project->tasks()->create(['title' => 'Cascade check']);

        $project->delete();

        $this->assertDatabaseMissing('tasks', ['id' => $task->id]);
    }

    private function authenticateAs(User $user): static
    {
        return $this->withToken($user->createToken('tasks-test')->plainTextToken);
    }
}
