<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_returns_user_scoped_statistics_and_task_lists(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Owned project']);
        $secondProject = $user->projects()->create(['name' => 'Second project']);
        $otherProject = $otherUser->projects()->create(['name' => 'Other project']);
        $today = today()->toDateString();
        $yesterday = today()->subDay()->toDateString();
        $tomorrow = today()->addDay()->toDateString();

        $project->tasks()->create([
            'title' => 'Overdue pending',
            'status' => 'pending',
            'due_date' => $yesterday,
        ]);
        $project->tasks()->create([
            'title' => 'Due today',
            'status' => 'in_progress',
            'due_date' => $today,
        ]);
        $secondProject->tasks()->create([
            'title' => 'Upcoming',
            'status' => 'in_progress',
            'priority' => 'high',
            'due_date' => $tomorrow,
        ]);
        $secondProject->tasks()->create([
            'title' => 'Completed in the past',
            'status' => 'completed',
            'due_date' => $yesterday,
        ]);
        $secondProject->tasks()->create([
            'title' => 'Completed in the future',
            'status' => 'completed',
            'due_date' => $tomorrow,
        ]);
        $otherProject->tasks()->create([
            'title' => 'Another user overdue task',
            'status' => 'pending',
            'due_date' => $yesterday,
        ]);

        $this->withToken($user->createToken('dashboard-test')->plainTextToken)
            ->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_projects', 2)
            ->assertJsonPath('data.statistics.total_tasks', 5)
            ->assertJsonPath('data.statistics.pending_tasks', 1)
            ->assertJsonPath('data.statistics.in_progress_tasks', 2)
            ->assertJsonPath('data.statistics.completed_tasks', 2)
            ->assertJsonPath('data.statistics.overdue_tasks', 1)
            ->assertJsonPath('data.statistics.tasks_due_today', 1)
            ->assertJsonCount(5, 'data.recently_created_tasks')
            ->assertJsonPath('data.upcoming_tasks.0.title', 'Upcoming')
            ->assertJsonCount(1, 'data.upcoming_tasks')
            ->assertDontSee('Another user overdue task');
    }

    public function test_dashboard_returns_zero_statistics_and_empty_task_lists_when_empty(): void
    {
        $user = User::factory()->create();

        $this->withToken($user->createToken('dashboard-test')->plainTextToken)
            ->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total_projects', 0)
            ->assertJsonPath('data.statistics.total_tasks', 0)
            ->assertJsonPath('data.statistics.pending_tasks', 0)
            ->assertJsonPath('data.statistics.in_progress_tasks', 0)
            ->assertJsonPath('data.statistics.completed_tasks', 0)
            ->assertJsonPath('data.statistics.overdue_tasks', 0)
            ->assertJsonPath('data.statistics.tasks_due_today', 0)
            ->assertJsonCount(0, 'data.recently_created_tasks')
            ->assertJsonCount(0, 'data.upcoming_tasks');
    }

    public function test_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/v1/dashboard')->assertUnauthorized();
    }

    public function test_dashboard_limits_recent_and_upcoming_task_lists(): void
    {
        $user = User::factory()->create();
        $project = $user->projects()->create(['name' => 'Owned project']);

        foreach (range(1, 7) as $number) {
            $project->tasks()->create([
                'title' => 'Recent '.$number,
                'due_date' => today()->addDays($number)->toDateString(),
            ]);
        }

        $this->withToken($user->createToken('dashboard-test')->plainTextToken)
            ->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonCount(5, 'data.recently_created_tasks')
            ->assertJsonPath('data.recently_created_tasks.0.title', 'Recent 7')
            ->assertJsonCount(5, 'data.upcoming_tasks')
            ->assertJsonPath('data.upcoming_tasks.0.title', 'Recent 1');
    }
}
