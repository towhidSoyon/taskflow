<?php

namespace App\Modules\Authentication\Actions;

use App\Models\User;
use App\Modules\Authentication\Services\AccessTokenService;

class LogoutUser
{
    public function __construct(private readonly AccessTokenService $accessTokens) {}

    public function execute(User $user): void
    {
        $this->accessTokens->revokeCurrent($user);
    }
}
