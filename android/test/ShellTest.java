package ir.hamrahmadar.app2;
import static org.junit.Assert.*;
import android.app.Activity;import android.content.Intent;import android.net.Uri;import android.os.Looper;import android.webkit.*;import android.view.ViewGroup;
import java.io.*;import org.junit.*;import org.junit.runner.RunWith;import org.robolectric.*;import org.robolectric.android.controller.ActivityController;import org.robolectric.annotation.Config;import org.robolectric.shadows.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk={23,34})
public class ShellTest{
 ActivityController<MainActivity> c;MainActivity a;WebView w;ShadowWebView sw;
 @Before public void up(){c=Robolectric.buildActivity(MainActivity.class).setup();a=c.get();w=(WebView)((ViewGroup)a.findViewById(android.R.id.content)).getChildAt(0);sw=Shadows.shadowOf(w);}
 static void idle(){Shadows.shadowOf(Looper.getMainLooper()).idle();}
 @Test public void opens(){assertEquals("https://mother.tadbirgaransh.com/app/mother.html",sw.getLastLoadedUrl());assertTrue(w.getSettings().getDomStorageEnabled());assertNotNull(sw.getJavascriptInterface("Android"));}
 @Test public void serves()throws Exception{
  WebResourceResponse r=a.serve(Uri.parse(MainActivity.BASE+"/app/mother.html"));assertEquals("text/html",r.getMimeType());
  assertTrue(new BufferedReader(new InputStreamReader(r.getData(),"UTF-8")).readLine().startsWith("<!DOCTYPE"));
  assertEquals("font/woff2",a.serve(Uri.parse(MainActivity.BASE+"/app/fonts/Vazirmatn-Bold.woff2")).getMimeType());
  assertNull(a.serve(Uri.parse(MainActivity.BASE+"/api/index.php?a=ping")));assertNull(a.serve(Uri.parse("https://wa.me/1")));
  assertEquals(404,a.serve(Uri.parse(MainActivity.BASE+"/x")).getStatusCode());assertEquals(404,a.serve(Uri.parse(MainActivity.BASE+"/app/%2e%2e/x")).getStatusCode());}
 @Test public void links(){
  assertFalse(a.external(MainActivity.BASE+"/app/mother.html"));
  assertTrue(a.external("tel:115"));assertEquals(Intent.ACTION_DIAL,Shadows.shadowOf(a).getNextStartedActivity().getAction());
  assertTrue(a.external("https://wa.me/98912"));assertEquals("https://wa.me/98912",Shadows.shadowOf(a).getNextStartedActivity().getDataString());
  assertTrue(a.external("intent://x#Intent;end"));assertTrue(a.external("file:///etc/hosts"));assertNull(Shadows.shadowOf(a).getNextStartedActivity());}
 @Test public void saves()throws Exception{
  assertTrue(a.new Bridge().saveFile("mama-backup.json","{\"س\":1}"));idle();
  ShadowActivity.IntentForResult i=Shadows.shadowOf(a).getNextStartedActivityForResult();assertEquals(Intent.ACTION_CREATE_DOCUMENT,i.intent.getAction());assertEquals("application/json",i.intent.getType());
  Uri u=Uri.parse("content://t/1");ByteArrayOutputStream o=new ByteArrayOutputStream();Shadows.shadowOf(a.getContentResolver()).registerOutputStream(u,o);
  Shadows.shadowOf(a).receiveResult(i.intent,Activity.RESULT_OK,new Intent().setData(u));assertEquals("{\"س\":1}",o.toString("UTF-8"));assertTrue(sw.getLastEvaluatedJavascript().contains("onNativeSaved(true)"));
  a.new Bridge().saveFile("a.json","x");idle();i=Shadows.shadowOf(a).getNextStartedActivityForResult();Shadows.shadowOf(a).receiveResult(i.intent,Activity.RESULT_CANCELED,null);assertTrue(sw.getLastEvaluatedJavascript().contains("onNativeSaved(false)"));}
 @Test public void clipShareBack(){
  MainActivity.Bridge b=a.new Bridge();assertTrue(b.copyText("سلام"));assertEquals("سلام",b.readClip());
  b.share("x");idle();assertEquals(Intent.ACTION_CHOOSER,Shadows.shadowOf(a).getNextStartedActivity().getAction());
  a.onBackPressed();ValueCallback<String> v=sw.getLastEvaluatedJavascriptCallback();v.onReceiveValue("1");assertFalse(a.isFinishing());v.onReceiveValue("0");assertTrue(a.isFinishing());c.pause().stop().destroy();}
 @Test public void mic(){
  final int[] g={0,0};PermissionRequest r=new PermissionRequest(){public Uri getOrigin(){return Uri.parse(MainActivity.BASE+"/");}public String[] getResources(){return new String[]{RESOURCE_AUDIO_CAPTURE};}public void grant(String[] x){g[0]++;}public void deny(){g[1]++;}};
  WebChromeClient k=sw.getWebChromeClient();k.onPermissionRequest(r);assertEquals(0,g[0]);
  a.onRequestPermissionsResult(3,new String[]{"x"},new int[]{-1});assertEquals(1,g[1]);
  Shadows.shadowOf(a.getApplication()).grantPermissions("android.permission.RECORD_AUDIO");k.onPermissionRequest(r);assertEquals(1,g[0]);}
}
