<?php

namespace App\Modules\Tasks\Actions;

use App\Models\Task;

class DeleteTask
{
    public function execute(Task $task): void
    {
        $task->delete();
    }
}
