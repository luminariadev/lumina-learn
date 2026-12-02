<?php

declare(strict_types=1);

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Model events must stay enabled: HasPublicUuid fills the uuid column on "creating".
     */
    public function run(): void
    {
        $this->call(DemoSeeder::class);
    }
}
