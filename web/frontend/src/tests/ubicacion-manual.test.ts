import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { comunasUbicacionManual, esPuntoManualValido } from '../pages/reportes/ubicacionManual'

describe('Selector manual de ubicación (#338)', () => {
  it('reutiliza el catálogo de ciudades y comunas', () => {
    assert.deepEqual(comunasUbicacionManual('Temuco'), ['Temuco', 'Padre Las Casas'])
    assert.deepEqual(comunasUbicacionManual('Villarrica'), ['Villarrica', 'Pucón'])
    assert.equal(comunasUbicacionManual('Temuco').includes('Pucón'), false)
    assert.deepEqual(comunasUbicacionManual(''), [])
  })
  it('acepta puntos regionales y rechaza puntos ausentes o fuera de límites', () => {
    assert.equal(esPuntoManualValido({ latitud: -38.7359, longitud: -72.5904 }), true)
    assert.equal(esPuntoManualValido(null), false)
    assert.equal(esPuntoManualValido({ latitud: -33.45, longitud: -70.66 }), false)
    assert.equal(esPuntoManualValido({ latitud: NaN, longitud: -72.59 }), false)
  })

  it('incluye los bordes del rectángulo y excluye cada lado exterior', () => {
    for (const [latitud, longitud] of [[-39.7, -73.9], [-37.4, -71]]) {
      assert.equal(esPuntoManualValido({ latitud, longitud }), true)
    }

    for (const [latitud, longitud] of [
      [-39.70001, -72.5], [-37.39999, -72.5], [-38.5, -73.90001], [-38.5, -70.99999],
    ]) {
      assert.equal(esPuntoManualValido({ latitud, longitud }), false)
    }
  })

  it('rechaza NaN e infinitos en ambos ejes', () => {
    for (const valor of [NaN, Infinity, -Infinity]) {
      assert.equal(esPuntoManualValido({ latitud: valor, longitud: -72.5 }), false)
      assert.equal(esPuntoManualValido({ latitud: -38.5, longitud: valor }), false)
    }
  })
})
