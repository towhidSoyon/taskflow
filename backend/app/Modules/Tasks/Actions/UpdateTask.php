<?php

namespace App\Modules\Tasks\Actions;

use App\Models\Task;

class UpdateTask
{
    /**
     * @param  array{title?: string, description?: ?string, status?: string, priority?: string, due_date?: ?string}  $attributes
     */
    public function execute(Task $task, array $attributes): Task
    {
        $task->update($attributes);

        return $task;
    }
}
