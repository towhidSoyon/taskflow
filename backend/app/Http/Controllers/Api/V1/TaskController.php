<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\TaskStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Tasks\UpdateTaskRequest;
use App\Http\Requests\Api\V1\Tasks\UpdateTaskStatusRequest;
use App\Http\Resources\Api\V1\TaskResource;
use App\Models\Task;
use App\Modules\Tasks\Actions\DeleteTask;
use App\Modules\Tasks\Actions\UpdateTask;
use App\Modules\Tasks\Actions\UpdateTaskStatus;
use Illuminate\Http\JsonResponse;

class TaskController extends Controller
{
    public function show(Task $task): TaskResource
    {
        $this->authorize('view', $task);

        return TaskResource::make($task);
    }

    public function update(UpdateTaskRequest $request, Task $task, UpdateTask $updateTask): TaskResource
    {
        return TaskResource::make(
            $updateTask->execute($task, $request->validated()),
        );
    }

    public function destroy(Task $task, DeleteTask $deleteTask): JsonResponse
    {
        $this->authorize('delete', $task);
        $deleteTask->execute($task);

        return response()->json([
            'data' => [
                'message' => 'Task deleted successfully.',
            ],
        ]);
    }

    public function updateStatus(
        UpdateTaskStatusRequest $request,
        Task $task,
        UpdateTaskStatus $updateTaskStatus,
    ): TaskResource {
        return TaskResource::make(
            $updateTaskStatus->execute(
                $task,
                TaskStatus::from($request->validated('status')),
            ),
        );
    }
}
