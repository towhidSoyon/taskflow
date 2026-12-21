<?php

namespace App\Policies;

use App\Models\Task;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class TaskPolicy
{
    public function view(User $user, Task $task): Response
    {
        return $this->ownershipResponse($user, $task);
    }

    public function update(User $user, Task $task): Response
    {
        return $this->ownershipResponse($user, $task);
    }

    public function delete(User $user, Task $task): Response
    {
        return $this->ownershipResponse($user, $task);
    }

    private function ownershipResponse(User $user, Task $task): Response
    {
        return $task->project->user_id === $user->getKey()
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
