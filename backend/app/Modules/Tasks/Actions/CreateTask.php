<?php

namespace App\Modules\Tasks\Actions;

use App\Models\Project;
use App\Models\Task;

class CreateTask
{
    /**
     * @param  array{title: string, description?: ?string, status?: string, priority?: string, due_date?: ?string}  $attributes
     */
    public function execute(Project $project, array $attributes): Task
    {
        return $project->tasks()->create($attributes);
    }
}
