<?php

namespace App\Modules\Projects\Actions;

use App\Models\Project;

class DeleteProject
{
    public function execute(Project $project): void
    {
        $project->delete();
    }
}
