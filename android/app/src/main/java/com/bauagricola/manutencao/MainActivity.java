package com.bauagricola.manutencao;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Abre o app de manutenção (o mesmo do site) em tela cheia. As telas se atualizam sozinhas pelo site. */
public class MainActivity extends Activity {
    private static final String ENDERECO = "https://geanbau.github.io/manutencao/";
    private static final String HOST = "geanbau.github.io";
    private WebView web;

    @Override
    protected void onCreate(Bundle salvo) {
        super.onCreate(salvo);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        int versaoInstalada = 1;
        try { versaoInstalada = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { /* fica 1 */ }
        s.setUserAgentString(s.getUserAgentString() + " BauAgricolaApp/" + versaoInstalada);   // o site usa para avisar quando tem APK novo

        web.setWebChromeClient(new WebChromeClient());   // mostra as perguntas do tipo "Sair do app?"
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost()) || "file".equals(u.getScheme())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* sem app para abrir */ }
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError erro) {
                if (req.isForMainFrame()) v.loadUrl("file:///android_asset/sem_internet.html");
            }
        });

        if (salvo != null) web.restoreState(salvo);
        else web.loadUrl(ENDERECO);
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        web.saveState(estado);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onPause() { web.onPause(); super.onPause(); }
}
