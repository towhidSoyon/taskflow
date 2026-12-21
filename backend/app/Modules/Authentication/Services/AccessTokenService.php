<?php

namespace App\Modules\Authentication\Services;

use App\Models\User;
use Illuminate\Auth\AuthenticationException;
use Laravel\Sanctum\PersonalAccessToken;

class AccessTokenService
{
    public function issue(User $user): string
    {
        return $user->createToken('taskflow-api')->plainTextToken;
    }

    public function revokeCurrent(User $user): void
    {
        $token = $user->currentAccessToken();

        if (! $token instanceof PersonalAccessToken) {
            throw new AuthenticationException('A personal access token is required.');
        }

        $token->delete();
    }
}
