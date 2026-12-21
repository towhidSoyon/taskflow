<?php

namespace App\Http\Resources\Api\V1;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AuthTokenResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var User $user */
        $user = $this->resource['user'];

        return [
            'token_type' => 'Bearer',
            'access_token' => $this->resource['access_token'],
            'user' => UserResource::make($user)->resolve($request),
        ];
    }
}
