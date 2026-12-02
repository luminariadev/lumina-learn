<?php

use Illuminate\Support\Facades\Route;

// lumina-api is API only. The web app (apps/web) is served separately.
Route::get('/', fn () => response()->json([
    'service' => 'lumina-api',
    'docs' => 'See /api/v1/health',
]));
