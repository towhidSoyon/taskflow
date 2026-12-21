<?php

namespace App\Modules\Tasks\Actions;

use App\Enums\TaskStatus;
use App\Models\Task;

class UpdateTaskStatus
{
    public function execute(Task $task, TaskStatus $status): Task
    {
        $task->status = $status;
        $task->save();

        return $task;
    }
}
