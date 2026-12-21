<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Tasks\IndexTasksRequest;
use App\Http\Requests\Api\V1\Tasks\StoreTaskRequest;
use App\Http\Resources\Api\V1\TaskResource;
use App\Models\Project;
use App\Modules\Tasks\Actions\CreateTask;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\Response;

class ProjectTaskController extends Controller
{
    public function index(IndexTasksRequest $request, Project $project): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $query = $project->tasks()
            ->when(
                filled($filters['status'] ?? null),
                fn (Builder $query) => $query->where('status', $filters['status']),
            )
            ->when(
                filled($filters['priority'] ?? null),
                fn (Builder $query) => $query->where('priority', $filters['priority']),
            )
            ->when(
                filled($filters['due_date'] ?? null),
                fn (Builder $query) => $query->whereDate('due_date', $filters['due_date']),
            )
            ->when(
                filled($filters['due_date_from'] ?? null),
                fn (Builder $query) => $query->whereDate('due_date', '>=', $filters['due_date_from']),
            )
            ->when(
                filled($filters['due_date_to'] ?? null),
                fn (Builder $query) => $query->whereDate('due_date', '<=', $filters['due_date_to']),
            )
            ->when(
                filled($filters['search'] ?? null),
                function (Builder $query) use ($filters): void {
                    $search = '%'.$filters['search'].'%';

                    $query->where(function (Builder $query) use ($search): void {
                        $query->where('title', 'like', $search)
                            ->orWhere('description', 'like', $search);
                    });
                },
            );

        $sort = $filters['sort'] ?? 'created_at';
        $direction = $filters['direction'] ?? 'desc';

        if ($sort === 'priority') {
            $priorityOrder = $direction === 'asc'
                ? "CASE priority WHEN 'low' THEN 1 WHEN 'medium' THEN 2 WHEN 'high' THEN 3 END ASC"
                : "CASE priority WHEN 'low' THEN 1 WHEN 'medium' THEN 2 WHEN 'high' THEN 3 END DESC";

            $query->orderByRaw($priorityOrder);
        } else {
            $query->orderBy($sort, $direction);
        }

        $tasks = $query
            ->orderBy('id', $direction)
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return TaskResource::collection($tasks);
    }

    public function store(StoreTaskRequest $request, Project $project, CreateTask $createTask): JsonResponse
    {
        $task = $createTask->execute($project, $request->validated());

        return TaskResource::make($task)
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }
}
