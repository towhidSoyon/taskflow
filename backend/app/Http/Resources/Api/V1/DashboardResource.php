<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DashboardResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'statistics' => $this->resource['statistics'],
            'recently_created_tasks' => TaskResource::collection(
                $this->resource['recently_created_tasks'],
            )->resolve($request),
            'upcoming_tasks' => TaskResource::collection(
                $this->resource['upcoming_tasks'],
            )->resolve($request),
        ];
    }
}
