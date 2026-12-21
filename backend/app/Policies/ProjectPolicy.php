<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class ProjectPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Project $project): Response
    {
        return $this->ownershipResponse($user, $project);
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Project $project): Response
    {
        return $this->ownershipResponse($user, $project);
    }

    public function delete(User $user, Project $project): Response
    {
        return $this->ownershipResponse($user, $project);
    }

    private function ownershipResponse(User $user, Project $project): Response
    {
        return $project->user_id === $user->getKey()
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
