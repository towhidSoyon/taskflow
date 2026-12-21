<?php

namespace App\Modules\Authentication\Actions;

use App\Models\User;
use App\Modules\Authentication\Services\AccessTokenService;
use Illuminate\Support\Facades\DB;

class RegisterUser
{
    public function __construct(private readonly AccessTokenService $accessTokens) {}

    /**
     * @param  array{name: string, email: string, password: string}  $attributes
     * @return array{user: User, access_token: string}
     */
    public function execute(array $attributes): array
    {
        return DB::transaction(function () use ($attributes): array {
            $user = User::create([
                'name' => $attributes['name'],
                'email' => $attributes['email'],
                'password' => $attributes['password'],
            ]);

            return [
                'user' => $user,
                'access_token' => $this->accessTokens->issue($user),
            ];
        });
    }
}
