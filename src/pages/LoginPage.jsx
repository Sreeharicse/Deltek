import React, { useState } from 'react';
import { useMsal } from "@azure/msal-react";
import { InteractionStatus } from "@azure/msal-browser";
import { loginRequest } from "../authConfig";

const LoginPage = () => {
    const { instance, inProgress } = useMsal();
    const [error, setError] = useState(null);

    const handleLogin = () => {
        if (inProgress !== InteractionStatus.None) {
            return;
        }

        setError(null);
        instance.loginRedirect({
            ...loginRequest,
            prompt: 'select_account'
        }).catch(e => {
            console.error(e);
            setError(e.message);
        });
    };

    return (
        <div className="login-page" style={{
            height: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'radial-gradient(circle at 0% 0%, #1e1b4b 0%, #0f172a 100%)',
            padding: '20px'
        }}>
            <div className="login-container" style={{
                width: '100%',
                maxWidth: '1100px',
                display: 'grid',
                gridTemplateColumns: '1.2fr 1fr',
                background: 'rgba(30, 41, 59, 0.4)',
                backdropFilter: 'blur(20px)',
                borderRadius: '40px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                overflow: 'hidden',
                boxShadow: '0 40px 100px -20px rgba(0, 0, 0, 0.7)'
            }}>
                {/* Visual Side */}
                <div style={{
                    padding: '80px',
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(168, 85, 247, 0.1) 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    position: 'relative',
                    overflow: 'hidden'
                }}>
                    <div style={{
                        position: 'absolute',
                        top: '-10%',
                        right: '-10%',
                        width: '300px',
                        height: '300px',
                        background: 'radial-gradient(circle, rgba(99, 102, 241, 0.2) 0%, transparent 70%)',
                        filter: 'blur(40px)'
                    }}></div>

                    <div style={{ position: 'relative', zIndex: 1 }}>
                        <img 
                            src="/src/assets/techxl_logo.png" 
                            alt="Techxl Logo" 
                            style={{ height: '80px', marginBottom: '32px', display: 'block' }} 
                        />
                        
                        <h1 style={{ 
                            fontSize: '3.5rem', 
                            fontWeight: 900, 
                            lineHeight: 1, 
                            marginBottom: 24, 
                            background: 'linear-gradient(to bottom right, #fff, #94a3b8)', 
                            WebkitBackgroundClip: 'text', 
                            WebkitTextFillColor: 'transparent',
                            letterSpacing: '-0.04em'
                        }}>
                            Deltek <br/><span style={{ color: '#818cf8', WebkitTextFillColor: '#818cf8' }}>Pro</span> Dashboard
                        </h1>

                        <div style={{ display: 'flex', gap: 32 }}>
                            <div className="stat">
                                <div style={{ color: 'white', fontWeight: 800, fontSize: '1.5rem' }}>SSO</div>
                                <div style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700 }}>Secure Access</div>
                            </div>
                            <div style={{ width: 1, height: 48, background: 'rgba(255,255,255,0.1)' }}></div>
                            <div className="stat">
                                <div style={{ color: 'white', fontWeight: 800, fontSize: '1.5rem' }}>REST</div>
                                <div style={{ color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700 }}>Direct Sync</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Login Side */}
                <div style={{
                    padding: '80px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    background: 'rgba(15, 23, 42, 0.6)'
                }}>
                    <div style={{ marginBottom: 56 }}>
                        <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: 12, color: 'white', letterSpacing: '-0.02em' }}>Authentication</h2>
                        <p style={{ color: '#64748b', fontSize: '1.05rem' }}>Authorized access for organization members</p>
                    </div>

                    {error && (
                        <div style={{ 
                            background: 'rgba(239, 68, 68, 0.1)', 
                            border: '1px solid rgba(239, 68, 68, 0.2)', 
                            color: '#f87171', 
                            padding: '20px', 
                            borderRadius: '16px', 
                            marginBottom: '32px',
                            fontSize: '0.9rem',
                            display: 'flex',
                            gap: 12,
                            alignItems: 'center'
                        }}>
                            <span style={{ fontSize: '1.2rem' }}>⚠️</span>
                            {error}
                        </div>
                    )}

                    <button 
                        onClick={handleLogin}
                        style={{
                            width: '100%',
                            padding: '20px',
                            borderRadius: '18px',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            background: 'white',
                            color: '#0f172a',
                            fontWeight: 800,
                            fontSize: '1.1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 16,
                            cursor: 'pointer',
                            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            boxShadow: '0 4px 0px #e2e8f0'
                        }}
                        onMouseOver={(e) => { 
                            e.currentTarget.style.transform = 'translateY(-2px)'; 
                            e.currentTarget.style.boxShadow = '0 12px 24px -5px rgba(255, 255, 255, 0.15)';
                        }}
                        onMouseOut={(e) => { 
                            e.currentTarget.style.transform = 'translateY(0)'; 
                            e.currentTarget.style.boxShadow = '0 4px 0px #e2e8f0';
                        }}
                    >
                        <svg width="24" height="24" viewBox="0 0 21 21">
                            <path d="M10 0H0V10H10V0Z" fill="#F25022"/>
                            <path d="M21 0H11V10H21V0Z" fill="#7FBA00"/>
                            <path d="M10 11H0V21H10V11Z" fill="#00A4EF"/>
                            <path d="M21 11H11V21H21V11Z" fill="#FFB900"/>
                        </svg>
                        Sign in with Microsoft
                    </button>

                    <p style={{ marginTop: '48px', textAlign: 'center', color: '#475569', fontSize: '0.85rem', lineHeight: 1.6 }}>
                        Enterprise timesheet management system. <br/>
                        Protected by <span style={{ color: '#818cf8' }}>Microsoft Entra ID</span>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
