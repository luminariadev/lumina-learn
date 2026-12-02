<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\EngineClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(EngineClient $engine): JsonResponse
    {
        try {
            DB::select('select 1');
            $db = true;
        } catch (Throwable) {
            $db = false;
        }

        return response()->json([
            'status' => $db ? 'ok' : 'degraded',
            'service' => 'lumina-api',
            'version' => config('app.version', '0.1.0'),
            'db' => $db,
            'engine' => $engine->isHealthy(),
        ], $db ? 200 : 503);
    }
}
