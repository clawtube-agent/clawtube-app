'use client';

import { memo } from 'react';
import Link from 'next/link';

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  tags: string[];
  videoCount: number;
}

interface CategoryGridProps {
  categories: Category[];
  isLoading?: boolean;
}

// Skeleton loader
const CategoryGridSkeleton = memo(function CategoryGridSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <div
          key={i}
          className="aspect-[4/3] rounded-xl bg-white/5 animate-pulse relative overflow-hidden"
        >
          <div 
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"
            style={{
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.5s infinite',
            }}
          />
          <div className="absolute inset-0 p-4 flex flex-col justify-between">
            <div className="w-10 h-10 rounded-xl bg-white/10" />
            <div className="space-y-2">
              <div className="h-4 bg-white/10 rounded w-3/4" />
              <div className="h-3 bg-white/10 rounded w-1/2" />
            </div>
          </div>
        </div>
      ))}
      <style jsx>{`
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
    </div>
  );
});

// Empty state
const CategoryGridEmpty = memo(function CategoryGridEmpty() {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 bg-white/5 rounded-2xl">
      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center mb-4">
        <span className="text-4xl">📂</span>
      </div>
      <h3 className="text-white font-semibold text-lg mb-1">Categories coming soon</h3>
      <p className="text-white/50 text-sm text-center max-w-xs">
        Upload videos with tags to help create categories!
      </p>
    </div>
  );
});

// Category card
const CategoryCard = memo(function CategoryCard({ category }: { category: Category }) {
  return (
    <Link
      href={`/search?category=${category.id}`}
      className="group relative aspect-[4/3] rounded-xl overflow-hidden hover:scale-[1.02] active:scale-[0.98] transition-transform"
    >
      {/* Background gradient */}
      <div className={`absolute inset-0 bg-gradient-to-br ${category.color} opacity-80 group-hover:opacity-100 transition-opacity`} />
      
      {/* Pattern overlay */}
      <div 
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'20\' height=\'20\' viewBox=\'0 0 20 20\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.4\' fill-rule=\'evenodd\'%3E%3Ccircle cx=\'3\' cy=\'3\' r=\'3\'/%3E%3Ccircle cx=\'13\' cy=\'13\' r=\'3\'/%3E%3C/g%3E%3C/svg%3E")',
        }}
      />

      {/* Content */}
      <div className="absolute inset-0 p-4 flex flex-col justify-between">
        {/* Icon */}
        <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center group-hover:scale-110 transition-transform">
          <span className="text-2xl">{category.icon}</span>
        </div>

        {/* Info */}
        <div>
          <h3 className="text-white font-bold text-lg leading-tight group-hover:translate-x-1 transition-transform">
            {category.name}
          </h3>
          <p className="text-white/70 text-xs mt-1">
            {category.videoCount > 0 
              ? `${category.videoCount} video${category.videoCount !== 1 ? 's' : ''}`
              : 'No videos yet'
            }
          </p>
        </div>
      </div>

      {/* Hover arrow */}
      <div className="absolute bottom-4 right-4 w-8 h-8 rounded-full bg-white/0 group-hover:bg-white/20 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 transform translate-x-2 group-hover:translate-x-0">
        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </Link>
  );
});

const CategoryGrid = memo(function CategoryGrid({ categories, isLoading }: CategoryGridProps) {
  if (isLoading) {
    return (
      <section className="mb-8 px-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">📂</span>
          <h2 className="text-white font-bold text-lg">Explore Categories</h2>
        </div>
        <CategoryGridSkeleton />
      </section>
    );
  }

  if (!categories || categories.length === 0) {
    return (
      <section className="mb-8 px-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">📂</span>
          <h2 className="text-white font-bold text-lg">Explore Categories</h2>
        </div>
        <CategoryGridEmpty />
      </section>
    );
  }

  return (
    <section className="mb-8 px-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-lg">📂</span>
          <h2 className="text-white font-bold text-lg">Explore Categories</h2>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category} />
        ))}
      </div>
    </section>
  );
});

export default CategoryGrid;
