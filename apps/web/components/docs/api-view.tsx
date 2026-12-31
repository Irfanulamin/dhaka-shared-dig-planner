"use client";
import dynamic from "next/dynamic";

// Scalar is large, so only this page loads it.
const Reference = dynamic(() => import("./api-reference"), { ssr: false, loading: () => <p role="status" className="px-6 py-16 text-center text-muted">Loading the API</p> });
export const ApiView = () => <Reference />;
