<?php

namespace App\Modules\Projects\Actions;

use App\Models\Project;
use App\Models\User;

class CreateProject
{
    /**
     * @param  array{name: string, description?: ?string, color?: ?string}  $attributes
     */
    public function execute(User $user, array $attributes): Project
    {
        return $user->projects()->create($attributes);
    }
}
