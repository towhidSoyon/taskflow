<?php

namespace App\Modules\Projects\Actions;

use App\Models\Project;

class UpdateProject
{
    /**
     * @param  array{name?: string, description?: ?string, color?: ?string}  $attributes
     */
    public function execute(Project $project, array $attributes): Project
    {
        $project->update($attributes);

        return $project;
    }
}
