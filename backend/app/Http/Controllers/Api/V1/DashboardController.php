<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\DashboardResource;
use App\Modules\Dashboard\Actions\GetDashboardSummary;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request, GetDashboardSummary $getDashboardSummary): DashboardResource
    {
        return DashboardResource::make(
            $getDashboardSummary->execute($request->user()),
        );
    }
}
