<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;

/** @mixin User */
class UserResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $showPrivate = $viewer !== null && ($viewer->id === $this->id || $viewer->canTeach());

        return [
            'id' => $this->uuid,
            'nim' => $this->nim,
            'name' => $this->name,
            'email' => $this->when($showPrivate, $this->email),
            'role' => $this->role->value,
            'is_active' => $this->is_active,
            'avatar_url' => $this->avatar_url,
            'headline' => $this->headline,
            'timezone' => $this->when($showPrivate, $this->timezone),
            'locale' => $this->when($showPrivate, $this->locale),
            'created_at' => $this->ts($this->created_at),
        ];
    }
}
