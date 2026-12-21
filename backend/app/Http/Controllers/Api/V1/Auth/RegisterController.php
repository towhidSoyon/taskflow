<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Auth\RegisterRequest;
use App\Http\Resources\Api\V1\AuthTokenResource;
use App\Modules\Authentication\Actions\RegisterUser;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

class RegisterController extends Controller
{
    public function __invoke(RegisterRequest $request, RegisterUser $registerUser): JsonResponse
    {
        return AuthTokenResource::make($registerUser->execute($request->validated()))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }
}
