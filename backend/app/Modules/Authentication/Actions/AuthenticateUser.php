<?php

namespace App\Modules\Authentication\Actions;

use App\Models\User;
use App\Modules\Authentication\Services\AccessTokenService;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Support\Facades\Hash;

class AuthenticateUser
{
    public function __construct(private readonly AccessTokenService $accessTokens) {}

    /**
     * @param  array{email: string, password: string}  $credentials
     * @return array{user: User, access_token: string}
     */
    public function execute(array $credentials): array
    {
        $user = User::query()->where('email', $credentials['email'])->first();

        if ($user === null || ! Hash::check($credentials['password'], $user->password)) {
            throw new AuthenticationException('Invalid email or password.');
        }

        return [
            'user' => $user,
            'access_token' => $this->accessTokens->issue($user),
        ];
    }
}
