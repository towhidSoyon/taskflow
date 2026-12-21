<?php

namespace App\Modules\Dashboard\Actions;

use App\Enums\TaskStatus;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class GetDashboardSummary
{
    /**
     * @return array{
     *     statistics: array<string, int>,
     *     recently_created_tasks: Collection<int, Task>,
     *     upcoming_tasks: Collection<int, Task>
     * }
     */
    public function execute(User $user): array
    {
        $date = today();
        $today = $date->toDateString();
        $tomorrow = $date->copy()->addDay()->toDateString();
        $stats = $this->ownedTasks($user)
            ->selectRaw('COUNT(*) as total_tasks')
            ->selectRaw('COUNT(CASE WHEN status = ? THEN 1 END) as pending_tasks', [
                TaskStatus::Pending->value,
            ])
            ->selectRaw('COUNT(CASE WHEN status = ? THEN 1 END) as in_progress_tasks', [
                TaskStatus::InProgress->value,
            ])
            ->selectRaw('COUNT(CASE WHEN status = ? THEN 1 END) as completed_tasks', [
                TaskStatus::Completed->value,
            ])
            ->selectRaw('COUNT(CASE WHEN due_date < ? AND status != ? THEN 1 END) as overdue_tasks', [
                $today,
                TaskStatus::Completed->value,
            ])
            ->selectRaw('COUNT(CASE WHEN due_date >= ? AND due_date < ? AND status != ? THEN 1 END) as tasks_due_today', [
                $today,
                $tomorrow,
                TaskStatus::Completed->value,
            ])
            ->first();

        return [
            'statistics' => [
                'total_projects' => $user->projects()->count(),
                'total_tasks' => (int) $stats->total_tasks,
                'pending_tasks' => (int) $stats->pending_tasks,
                'in_progress_tasks' => (int) $stats->in_progress_tasks,
                'completed_tasks' => (int) $stats->completed_tasks,
                'overdue_tasks' => (int) $stats->overdue_tasks,
                'tasks_due_today' => (int) $stats->tasks_due_today,
            ],
            'recently_created_tasks' => $this->ownedTasks($user)
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit(5)
                ->get(),
            'upcoming_tasks' => $this->ownedTasks($user)
                ->where('due_date', '>=', $tomorrow)
                ->where('status', '!=', TaskStatus::Completed->value)
                ->orderBy('due_date')
                ->orderBy('id')
                ->limit(5)
                ->get(),
        ];
    }

    /**
     * @return Builder<Task>
     */
    private function ownedTasks(User $user): Builder
    {
        return Task::query()->whereHas(
            'project',
            fn (Builder $projects): Builder => $projects->where('user_id', $user->getKey()),
        );
    }
}
